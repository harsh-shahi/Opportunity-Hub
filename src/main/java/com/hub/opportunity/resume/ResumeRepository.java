package com.hub.opportunity.resume;

import com.hub.opportunity.user.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ResumeRepository extends JpaRepository<Resume, Long> {
    List<Resume> findByUser(User user);
    Optional<Resume> findFirstByUserOrderByCreatedAtDesc(User user);
    @Query("select r from Resume r join fetch r.user where r.id in :ids")
    List<Resume> findAllWithUserByIdIn(@Param("ids") List<Long> ids);
}